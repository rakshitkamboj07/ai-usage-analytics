import {
  useMemo,
  useState,
} from "react";

import {
  Activity,
  Bot,
  CheckCircle2,
  Layers,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";

import type {
  LucideIcon,
} from "lucide-react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  CopilotStudioDashboardResponse,
  CopilotStudioAgentRecord,
} from "../../../schemas/copilotStudioDashboard.schema";


/* ============================================================
   SECTION 01 - Component Configuration
   ============================================================ */

export interface CopilotStudioAgentAnalyticsProps {

  readonly data: CopilotStudioDashboardResponse;
}

type SortOption =
  | "conversations"
  | "topics"
  | "tokens"
  | "name";

const PAGE_SIZE = 10;

const TOPIC_PAGE_SIZE = 10;

const panelClass =
  "min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

const inputClass =
  "h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100";


/* ============================================================
   SECTION 02 - Formatting Helpers
   ============================================================ */

function formatNumber(
  value: number | null | undefined,
): string {

  return value === null || value === undefined

    ? "—"

    : new Intl.NumberFormat("en-IN").format(value);
}


function formatPercentage(
  value: number | null | undefined,
): string {

  return value === null || value === undefined

    ? "—"

    : `${Number(value.toFixed(2))}%`;
}


function formatMoney(
  value: string | null,
  currency: "USD" | "INR",
): string {

  if (value === null) {
    return "—";
  }

  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "—";
  }

  return new Intl.NumberFormat(

    currency === "INR" ? "en-IN" : "en-US",

    {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    },

  ).format(amount);
}


function formatDate(
  value: string | null,
): string {

  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-IN", {

    day: "2-digit",

    month: "short",

    year: "numeric",

    timeZone: "Asia/Kolkata",

  }).format(date);
}


function agentKey(
  agent: CopilotStudioAgentRecord,
): string {

  return `${agent.environment}:${agent.agent_id}`;
}


/* ============================================================
   SECTION 03 - Compact KPI Card
   ============================================================ */

function KpiCard({

  title,
  value,
  description,
  icon: Icon,
  color,

}: {

  title: string;

  value: string;

  description: string;

  icon: LucideIcon;

  color: string;

}) {

  return (

    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">

      <div className="flex items-start gap-3">

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}
        >

          <Icon size={19} strokeWidth={1.8} />

        </div>

        <div className="min-w-0 flex-1">

          <p className="text-xs font-medium text-slate-600">
            {title}
          </p>

          <p className="mt-1 break-words text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>

          <p className="mt-1 text-[11px] leading-4 text-slate-500">
            {description}
          </p>

        </div>

      </div>

    </div>
  );
}


/* ============================================================
   SECTION 04 - Panel Heading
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

      <h2 className="text-base font-semibold text-slate-900">
        {title}
      </h2>

      <p className="mt-1 text-xs leading-5 text-slate-500">
        {description}
      </p>

    </div>
  );
}


/* ============================================================
   SECTION 05 - Status Badge
   ============================================================ */

function StatusBadge({

  status,

}: {

  status: string;

}) {

  const normalized = status.toLowerCase();

  const color =

    normalized === "active"

      ? "bg-emerald-50 text-emerald-700"

      : normalized === "inactive"

        ? "bg-slate-100 text-slate-600"

        : "bg-amber-50 text-amber-700";

  return (

    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-medium capitalize ${color}`}>

      {status.replaceAll("_", " ")}

    </span>
  );
}


/* ============================================================
   SECTION 06 - Agent KPI Cards
   ============================================================ */

function AgentKpis({

  data,

}: CopilotStudioAgentAnalyticsProps) {

  const overview = data.overview;

  return (

    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

      <KpiCard

        title="Total Agents"

        value={formatNumber(
          overview.total_agents,
        )}

        description="Retrieved agent inventory"

        icon={Bot}

        color="bg-blue-50 text-blue-600"

      />

      <KpiCard

        title="Configured Active"

        value={formatNumber(
          overview.configured_active_agents,
        )}

        description="Agents in active configuration state"

        icon={CheckCircle2}

        color="bg-emerald-50 text-emerald-600"

      />

      <KpiCard

        title="Agents with Activity"

        value={formatNumber(
          overview.agents_with_activity,
        )}

        description="During the reporting period"

        icon={Activity}

        color="bg-teal-50 text-teal-600"

      />

      <KpiCard

        title="Agent Topics"

        value={formatNumber(
          overview.total_topics,
        )}

        description={`${formatNumber(
          overview.total_components,
        )} total components`}

        icon={Layers}

        color="bg-violet-50 text-violet-600"

      />

    </div>
  );
}


/* ============================================================
   SECTION 07 - Component Distribution Chart
   ============================================================ */

function ComponentDistribution({

  data,

}: CopilotStudioAgentAnalyticsProps) {

  const distribution =

    [...data.components.distribution]

      .sort((a, b) => b.count - a.count)

      .slice(0, 8);

  return (

    <section className={panelClass}>

      <PanelHeading

        title="Agent Component Distribution"

        description="Top component categories across the selected environments."

      />

      {distribution.length === 0 ? (

        <div className="flex h-56 items-center justify-center text-sm text-slate-500">

          No component data available.

        </div>

      ) : (

        <div className="h-[290px] w-full">

          <ResponsiveContainer width="100%" height="100%">

            <BarChart

              data={distribution}

              layout="vertical"

              margin={{

                top: 5,

                right: 15,

                left: 0,

                bottom: 5,
              }}

            >

              <CartesianGrid

                stroke="#e2e8f0"

                strokeDasharray="3 4"

                horizontal={false}

              />

              <XAxis

                type="number"

                allowDecimals={false}

                tick={{ fontSize: 11 }}

                axisLine={false}

                tickLine={false}

              />

              <YAxis

                type="category"

                dataKey="label"

                width={120}

                tick={{ fontSize: 11, fill: "#64748b" }}

                axisLine={false}

                tickLine={false}

                tickFormatter={(value) =>

                  String(value).length > 19

                    ? `${String(value).slice(0, 17)}…`

                    : String(value)

                }

              />

              <Tooltip

                contentStyle={{

                  borderRadius: 12,

                  border: "1px solid #e2e8f0",

                  fontSize: 12,
                }}

              />

              <Bar

                dataKey="count"

                name="Components"

                fill="#6366f1"

                radius={[0, 5, 5, 0]}

                maxBarSize={22}

              />

            </BarChart>

          </ResponsiveContainer>

        </div>

      )}

    </section>
  );
}


/* ============================================================
   SECTION 08 - Agent Status Distribution
   ============================================================ */

function AgentStatusDistribution({

  data,

}: CopilotStudioAgentAnalyticsProps) {

  const states =
    data.agent_inventory.state_distribution;

  const provisioning =
    data.agent_inventory.provisioning_distribution;

  return (

    <section className={panelClass}>

      <PanelHeading

        title="Agent Availability & Provisioning"

        description="Current configuration and provisioning status of retrieved agents."

      />

      <div className="space-y-4">

        {states.map((row, index) => (

          <div key={`${row.label}-${index}`}>

            <div className="mb-2 flex items-center justify-between gap-3 text-xs">

              <span className="font-medium capitalize text-slate-700">
                {row.label.replaceAll("_", " ")}
              </span>

              <span className="text-slate-600">

                {formatNumber(row.count)}

                {" · "}

                {formatPercentage(row.percentage)}

              </span>

            </div>

            <div className="h-2 overflow-hidden rounded-full bg-slate-100">

              <div

                className="h-full rounded-full"

                style={{

                  width: `${row.percentage ?? 0}%`,

                  backgroundColor:

                    row.label.toLowerCase() === "active"

                      ? "#10b981"

                      : "#94a3b8",
                }}

              />

            </div>

          </div>

        ))}

        {states.length === 0 && (

          <p className="text-sm text-slate-500">

            No agent status distribution available.

          </p>

        )}

      </div>

      <div className="mt-6 border-t border-slate-100 pt-4">

        <h3 className="mb-3 text-xs font-semibold text-slate-700">

          Provisioning status

        </h3>

        <div className="max-h-[180px] space-y-3 overflow-y-auto">

          {provisioning.map((row, index) => (

            <div

              key={`${row.label}-${index}`}

              className="flex items-center justify-between gap-3 text-xs"

            >

              <span className="capitalize text-slate-600">

                {row.label.replaceAll("_", " ")}

              </span>

              <span className="font-semibold tabular-nums text-slate-800">

                {formatNumber(row.count)}

              </span>

            </div>

          ))}

          {provisioning.length === 0 && (

            <p className="text-xs text-slate-500">

              No provisioning information available.

            </p>

          )}

        </div>

      </div>

    </section>
  );
}


/* ============================================================
   SECTION 09 - Agent Detail Metric
   ============================================================ */

function DetailMetric({

  label,
  value,

}: {

  label: string;

  value: string;

}) {

  return (

    <div className="min-w-0 rounded-lg border border-slate-100 bg-slate-50 p-3">

      <p className="text-xs text-slate-500">

        {label}

      </p>

      <p className="mt-1 break-words text-sm font-semibold text-slate-900">

        {value}

      </p>

    </div>
  );
}


/* ============================================================
   SECTION 10 - Selected Agent Details
   ============================================================ */

function AgentDetails({

  agent,
  data,
  onClose,

}: {

  agent: CopilotStudioAgentRecord;

  data: CopilotStudioDashboardResponse;

  onClose: () => void;

}) {

  const [topicSearch, setTopicSearch] =
    useState("");

  const [topicLimit, setTopicLimit] =
    useState(TOPIC_PAGE_SIZE);

  const topics = data.components.topics.filter(

    (topic) =>

      topic.environment === agent.environment &&

      topic.agent_id === agent.agent_id,
  );

  const filteredTopics = topics.filter((topic) => {

    const query =
      topicSearch.trim().toLowerCase();

    return (

      !query ||

      topic.name.toLowerCase().includes(query) ||

      topic.component_type_name
        .toLowerCase()
        .includes(query)
    );
  });

  return (

    <section className={panelClass}>

      <div className="flex items-start justify-between gap-4">

        <div className="flex min-w-0 items-start gap-3">

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">

            <Bot size={24} />

          </div>

          <div className="min-w-0">

            <h2 className="break-words text-lg font-semibold text-slate-900">

              {agent.name}

            </h2>

            <div className="mt-1 flex flex-wrap items-center gap-2">

              <span className="text-xs text-slate-500">

                {agent.environment}

              </span>

              <StatusBadge status={agent.state} />

            </div>

          </div>

        </div>

        <button

          type="button"

          onClick={onClose}

          aria-label="Close agent details"

          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"

        >

          <X size={18} />

        </button>

      </div>


      {/* Agent activity and token metrics */}

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">

        <DetailMetric

          label="Conversations"

          value={formatNumber(agent.total_conversations)}

        />

        <DetailMetric

          label="Sessions"

          value={formatNumber(agent.total_sessions)}

        />

        <DetailMetric

          label="Engagement rate"

          value={formatPercentage(agent.engagement_rate)}

        />

        <DetailMetric

          label="Resolution rate"

          value={formatPercentage(agent.resolution_rate)}

        />

        <DetailMetric

          label="Total topics"

          value={formatNumber(agent.total_topics)}

        />

        <DetailMetric

          label="Total components"

          value={formatNumber(agent.total_components)}

        />

        <DetailMetric

          label="Selected tokens"

          value={formatNumber(agent.total_selected_tokens)}

        />

        <DetailMetric

          label="Knowledge sources"

          value={formatNumber(agent.knowledge_sources)}

        />

        <DetailMetric

          label="Estimated USD cost"

          value={formatMoney(agent.modeled_cost_usd, "USD")}

        />

        <DetailMetric

          label="Estimated INR cost"

          value={formatMoney(agent.modeled_cost_inr, "INR")}

        />

        <DetailMetric

          label="Last activity"

          value={formatDate(agent.last_activity_at)}

        />

        <DetailMetric

          label="Provisioning status"

          value={agent.provisioning_status.replaceAll("_", " ")}

        />

      </div>


      {/* Agent configuration */}

      <div className="mt-6 border-t border-slate-100 pt-5">

        <h3 className="mb-4 text-sm font-semibold text-slate-900">

          Agent Configuration

        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">

          {[
            ["Agent ID", agent.agent_id],

            ["Schema name", agent.schema_name ?? "—"],

            [
              "Managed",
              agent.is_managed === null
                ? "—"
                : agent.is_managed
                  ? "Yes"
                  : "No",
            ],

            ["Created", formatDate(agent.created_at)],

            ["Last modified", formatDate(agent.modified_at)],

            ["Published", formatDate(agent.published_at)],

            [
              "Language code",
              agent.language_code?.toString() ?? "—",
            ],

            [
              "Authentication mode code",
              agent.authentication_mode?.toString() ?? "—",
            ],

            [
              "Status code",
              agent.status_code?.toString() ?? "—",
            ],

          ].map(([label, value]) => (

            <div key={label} className="min-w-0">

              <p className="text-xs text-slate-500">
                {label}
              </p>

              <p className="mt-1 break-words text-sm font-medium text-slate-800">
                {value}
              </p>

            </div>

          ))}

        </div>

      </div>


      {/* Agent topic inventory */}

      <div className="mt-6 border-t border-slate-100 pt-5">

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

          <div>

            <h3 className="text-sm font-semibold text-slate-900">

              Agent Topics

            </h3>

            <p className="mt-1 text-xs text-slate-500">

              {formatNumber(topics.length)} retrieved topics

            </p>

          </div>

          <div className="relative">

            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-3 text-slate-400"
            />

            <input

              type="search"

              value={topicSearch}

              onChange={(event) => {

                setTopicSearch(event.target.value);

                setTopicLimit(TOPIC_PAGE_SIZE);

              }}

              placeholder="Search topics..."

              aria-label="Search agent topics"

              className={`${inputClass} w-full pl-9`}

            />

          </div>

        </div>

        {filteredTopics.length === 0 ? (

          <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">

            No matching topics available.

          </div>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full min-w-[550px] text-left text-sm">

              <thead className="bg-slate-50 text-xs text-slate-500">

                <tr>

                  <th className="px-3 py-3 font-medium">Topic</th>

                  <th className="px-3 py-3 font-medium">Type</th>

                  <th className="px-3 py-3 font-medium">Status</th>

                  <th className="px-3 py-3 font-medium">Last modified</th>

                </tr>

              </thead>

              <tbody>

                {filteredTopics.slice(0, topicLimit).map((topic) => (

                  <tr

                    key={`${topic.environment}:${topic.component_id}`}

                    className="border-b border-slate-100 last:border-0"

                  >

                    <td className="px-3 py-3 font-medium text-slate-800">

                      {topic.name}

                    </td>

                    <td className="px-3 py-3 text-slate-600">

                      {topic.component_type_name}

                    </td>

                    <td className="px-3 py-3">

                      <StatusBadge status={topic.state} />

                    </td>

                    <td className="px-3 py-3 text-slate-600">

                      {formatDate(topic.modified_at)}

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

            {topicLimit < filteredTopics.length && (

              <button

                type="button"

                onClick={() =>

                  setTopicLimit((current) =>

                    current + TOPIC_PAGE_SIZE,

                  )
                }

                className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50"

              >

                Show more topics

              </button>

            )}

          </div>

        )}

      </div>

      <p className="mt-5 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">

        Token costs are estimates based on the internal configured rate.
        Actual Microsoft billing and Copilot Credits consumption are unavailable.

      </p>

    </section>
  );
}


/* ============================================================
   SECTION 11 - Searchable Agent Inventory
   ============================================================ */

function AgentInventory({

  data,

}: CopilotStudioAgentAnalyticsProps) {

  const [search, setSearch] = useState("");

  const [environment, setEnvironment] = useState("ALL");

  const [state, setState] = useState("ALL");

  const [sort, setSort] =
    useState<SortOption>("conversations");

  const [page, setPage] = useState(1);

  const [selectedAgent, setSelectedAgent] =
    useState<string | null>(null);


  const states = useMemo(

    () => [...new Set(data.agents.map((agent) => agent.state))].sort(),

    [data.agents],
  );


  /* ----------------------------------------------------------
     Search, environment filter and agent status filter
     ---------------------------------------------------------- */

  const filteredAgents = useMemo(() => {

    const query = search.trim().toLowerCase();

    return data.agents

      .filter((agent) => {

        const searchable = [

          agent.name,

          agent.agent_id,

          agent.schema_name ?? "",

        ].join(" ").toLowerCase();

        return (

          (
            !query ||
            searchable.includes(query)
          ) &&

          (
            environment === "ALL" ||
            agent.environment === environment
          ) &&

          (
            state === "ALL" ||
            agent.state === state
          )
        );
      })

      .sort((a, b) => {

        if (sort === "name") {

          return a.name.localeCompare(b.name);
        }

        if (sort === "topics") {

          return b.total_topics - a.total_topics;
        }

        if (sort === "tokens") {

          return (

            (b.total_selected_tokens ?? -1) -

            (a.total_selected_tokens ?? -1)
          );
        }

        return b.total_conversations - a.total_conversations;
      });

  }, [

    data.agents,

    search,

    environment,

    state,

    sort,
  ]);


  /* ----------------------------------------------------------
     Pagination
     ---------------------------------------------------------- */

  const pageCount = Math.max(

    1,

    Math.ceil(filteredAgents.length / PAGE_SIZE),
  );

  const currentPage =
    Math.min(page, pageCount);

  const visibleAgents = filteredAgents.slice(

    (currentPage - 1) * PAGE_SIZE,

    currentPage * PAGE_SIZE,
  );

  const selected = filteredAgents.find(

    (agent) => agentKey(agent) === selectedAgent,
  );


  return (

    <div className="space-y-5">

      <section className={panelClass}>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

          <div>

            <h2 className="text-base font-semibold text-slate-900">

              Agent Inventory

            </h2>

            <p className="mt-1 text-xs text-slate-500">

              Browse agent configuration and open individual analytics.

            </p>

          </div>

          <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700">

            {formatNumber(filteredAgents.length)} agents

          </span>

        </div>


        {/* Search and filtering controls */}

        <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_170px_150px_160px]">

          <div className="relative">

            <Search

              size={16}

              className="pointer-events-none absolute left-3 top-3 text-slate-400"

            />

            <input

              type="search"

              value={search}

              onChange={(event) => {

                setSearch(event.target.value);

                setPage(1);

              }}

              aria-label="Search agents"

              placeholder="Search agent name or ID..."

              className={`${inputClass} w-full pl-9`}

            />

          </div>

          <select

            value={environment}

            aria-label="Filter by environment"

            className={inputClass}

            onChange={(event) => {

              setEnvironment(event.target.value);

              setPage(1);

            }}

          >

            <option value="ALL">

              All environments

            </option>

            {data.environments.map((item) => (

              <option key={item} value={item}>

                {item}

              </option>

            ))}

          </select>

          <select

            value={state}

            aria-label="Filter by agent status"

            className={inputClass}

            onChange={(event) => {

              setState(event.target.value);

              setPage(1);

            }}

          >

            <option value="ALL">All statuses</option>

            {states.map((item) => (

              <option key={item} value={item}>

                {item.replaceAll("_", " ")}

              </option>

            ))}

          </select>

          <select

            value={sort}

            aria-label="Sort agents"

            className={inputClass}

            onChange={(event) => {

              setSort(event.target.value as SortOption);

              setPage(1);

            }}

          >

            <option value="conversations">

              Most conversations

            </option>

            <option value="topics">

              Most topics

            </option>

            <option value="tokens">

              Most tokens

            </option>

            <option value="name">

              Agent name

            </option>

          </select>

        </div>


        {/* Inventory table */}

        {visibleAgents.length === 0 ? (

          <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center">

            <Bot size={32} className="mx-auto mb-3 text-slate-400" />

            <p className="text-sm font-medium text-slate-700">

              No matching agents

            </p>

            <p className="mt-1 text-xs text-slate-500">

              Change your search or filters.

            </p>

          </div>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full min-w-[850px] text-left text-sm">

              <thead className="bg-slate-50 text-xs text-slate-500">

                <tr>

                  <th className="px-3 py-3 font-medium">Agent</th>

                  <th className="px-3 py-3 font-medium">Environment</th>

                  <th className="px-3 py-3 font-medium">Status</th>

                  <th className="px-3 py-3 text-right font-medium">Topics</th>

                  <th className="px-3 py-3 text-right font-medium">Conversations</th>

                  <th className="px-3 py-3 text-right font-medium">Tokens</th>

                  <th className="px-3 py-3 text-right font-medium">Estimated cost</th>

                </tr>

              </thead>

              <tbody>

                {visibleAgents.map((agent) => (

                  <tr

                    key={agentKey(agent)}

                    className={`border-b border-slate-100 transition-colors ${

                      selectedAgent === agentKey(agent)

                        ? "bg-blue-50/70"

                        : "hover:bg-slate-50"
                    }`}

                  >

                    <td className="px-3 py-3">

                      <button

                        type="button"

                        onClick={() =>

                          setSelectedAgent(agentKey(agent))
                        }

                        className="flex items-center gap-2.5 text-left"

                        aria-expanded={

                          selectedAgent === agentKey(agent)
                        }

                      >

                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">

                          <Bot size={16} />

                        </span>

                        <span

                          title={agent.name}

                          className="max-w-[210px] truncate font-medium text-blue-700 hover:underline"

                        >

                          {agent.name}

                        </span>

                      </button>

                    </td>

                    <td className="px-3 py-3 text-xs text-slate-600">

                      {agent.environment}

                    </td>

                    <td className="px-3 py-3">

                      <StatusBadge status={agent.state} />

                    </td>

                    <td className="px-3 py-3 text-right tabular-nums text-slate-700">

                      {formatNumber(agent.total_topics)}

                    </td>

                    <td className="px-3 py-3 text-right font-medium tabular-nums text-slate-900">

                      {formatNumber(agent.total_conversations)}

                    </td>

                    <td className="px-3 py-3 text-right tabular-nums text-slate-600">

                      {formatNumber(agent.total_selected_tokens)}

                    </td>

                    <td className="px-3 py-3 text-right font-medium tabular-nums text-slate-800">

                      {formatMoney(agent.modeled_cost_inr, "INR")}

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}


        {/* Pagination controls */}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">

          <p className="text-xs text-slate-500">

            {

              filteredAgents.length === 0

                ? "0 agents"

                : `Showing ${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, filteredAgents.length)} of ${filteredAgents.length} agents`

            }

          </p>

          <div className="flex items-center gap-2">

            <button

              type="button"

              aria-label="Previous page"

              disabled={currentPage <= 1}

              onClick={() => setPage(currentPage - 1)}

              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"

            >

              <ChevronLeft size={16} />

            </button>

            <span className="px-2 text-xs text-slate-600">

              {currentPage} / {pageCount}

            </span>

            <button

              type="button"

              aria-label="Next page"

              disabled={currentPage >= pageCount}

              onClick={() => setPage(currentPage + 1)}

              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"

            >

              <ChevronRight size={16} />

            </button>

          </div>

        </div>

      </section>


      {/* Selected agent details */}

      {selected && (

        <AgentDetails

          key={agentKey(selected)}

          agent={selected}

          data={data}

          onClose={() => setSelectedAgent(null)}

        />

      )}

    </div>
  );
}


/* ============================================================
   SECTION 12 - Complete Agent Analytics Dashboard
   ============================================================ */

export default function CopilotStudioAgentAnalytics({

  data,

}: CopilotStudioAgentAnalyticsProps) {

  return (

    <div className="min-w-0 space-y-5">

      <AgentKpis data={data} />

      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">

        <ComponentDistribution data={data} />

        <AgentStatusDistribution data={data} />

      </div>

      <AgentInventory data={data} />

    </div>
  );
}