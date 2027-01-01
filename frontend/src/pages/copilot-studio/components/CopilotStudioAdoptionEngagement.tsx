import {
  Activity,
  CheckCircle2,
  Clock,
  MessageSquare,
  Info,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  CopilotStudioDashboardResponse,
} from "../../../schemas/copilotStudioDashboard.schema";


interface Props {
  readonly data: CopilotStudioDashboardResponse;
}

const panel =
  "min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

const tick = {
  fontSize: 11,
  fill: "#64748b",
};

const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid #e2e8f0",
  fontSize: 12,
};

function number(value: number | null | undefined): string {
  return value == null
    ? "—"
    : new Intl.NumberFormat("en-IN", {
        maximumFractionDigits: 2,
      }).format(value);
}

function percent(value: number | null | undefined): string {
  return value == null
    ? "—"
    : `${number(value)}%`;
}

function duration(value: number | null | undefined): string {
  if (value == null) return "—";

  const seconds = Math.round(value);
  const minutes = Math.floor(seconds / 60);

  return `${minutes}m ${seconds % 60}s`;
}

function day(value: string): string {
  const date = new Date(value);

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

function Heading({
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

function Empty({
  message,
}: {
  message: string;
}) {
  return (
    <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
      {message}
    </div>
  );
}

function Kpi({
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
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">

        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}>
          <Icon size={19} />
        </div>

        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-600">
            {title}
          </p>

          <p className="mt-1 break-words text-2xl font-bold text-slate-900">
            {value}
          </p>

          <p className="mt-1 text-[11px] text-slate-500">
            {description}
          </p>
        </div>

      </div>
    </div>
  );
}

function Distribution({
  rows,
}: {
  rows: {
    label: string;
    count: number;
    percentage: number | null;
  }[];
}) {
  const colors = [
    "#0d9488",
    "#2563eb",
    "#8b5cf6",
    "#f59e0b",
    "#94a3b8",
  ];

  if (!rows.length) {
    return <Empty message="No distribution data available." />;
  }

  return (
    <div className="space-y-5">
      {rows.map((row, index) => (
        <div key={`${row.label}-${index}`}>

          <div className="mb-2 flex items-center justify-between gap-3 text-xs">

            <span className="font-medium capitalize text-slate-700">
              {row.label.replaceAll("_", " ")}
            </span>

            <span className="text-slate-600">
              {number(row.count)} · {percent(row.percentage)}
            </span>

          </div>

          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full"
              style={{
                width: `${row.percentage ?? 0}%`,
                backgroundColor:
                  colors[index % colors.length],
              }}
            />
          </div>

        </div>
      ))}
    </div>
  );
}


/* ============================================================
   Weekly activity aggregation
   ============================================================ */

function buildWeeklyActivity(data: CopilotStudioDashboardResponse) {

  const groups = new Map<string, {
    week: string;
    firstDate: string;
    lastDate: string;
    days: number;
    conversations: number;
    sessions: number;
    engaged: number;
    resolved: number;
  }>();

  const daily = [...data.conversation_analytics.daily_trend]
    .sort((a, b) =>
      a.activity_date.localeCompare(b.activity_date)
    );

  for (const row of daily) {

    const date = new Date(`${row.activity_date}T00:00:00Z`);

    date.setUTCDate(
      date.getUTCDate() - (date.getUTCDay() + 6) % 7
    );

    const week = date.toISOString().slice(0, 10);

    const current = groups.get(week) ?? {
      week,
      firstDate: row.activity_date,
      lastDate: row.activity_date,
      days: 0,
      conversations: 0,
      sessions: 0,
      engaged: 0,
      resolved: 0,
    };

    current.lastDate = row.activity_date;
    current.days += 1;
    current.conversations += row.conversations;
    current.sessions += row.sessions;
    current.engaged += row.engaged_sessions;
    current.resolved += row.resolved_sessions;

    groups.set(week, current);
  }

  return [...groups.values()];
}


/* ============================================================
   Complete Adoption & Engagement Dashboard
   ============================================================ */

export default function CopilotStudioAdoptionEngagement({
  data,
}: Props) {

  const conversation = data.conversation_analytics;

  const kpis = conversation.kpis;

  const daily = conversation.daily_trend;

  const employees = data.employee_analytics.daily_trend;

  const mode = conversation.mode_summary;

  const weekly = buildWeeklyActivity(data);

  return (
    <div className="min-w-0 space-y-5">

      {/* Primary KPI cards */}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

        <Kpi
          title="Engagement Rate"
          value={percent(data.overview.engagement_rate)}
          description={`${number(kpis.engaged_sessions)} engaged sessions`}
          icon={Activity}
          color="bg-teal-50 text-teal-600"
        />

        <Kpi
          title="Resolution Rate"
          value={percent(data.overview.resolution_rate)}
          description={`${number(kpis.resolved_sessions)} resolved sessions`}
          icon={CheckCircle2}
          color="bg-emerald-50 text-emerald-600"
        />

        <Kpi
          title="Average Session Duration"
          value={duration(kpis.average_session_duration_seconds)}
          description={`${number(kpis.sessions_with_duration)} measured sessions`}
          icon={Clock}
          color="bg-violet-50 text-violet-600"
        />

        <Kpi
          title="Average Turns per Session"
          value={number(kpis.average_turns_per_session)}
          description={`${number(kpis.sessions_with_turn_count)} measured sessions`}
          icon={MessageSquare}
          color="bg-blue-50 text-blue-600"
        />

      </div>


      {/* Engagement and employee activity */}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">

        <section className={panel}>

          <Heading
            title="Engagement & Resolution Trend"
            description="Daily reported engagement and resolution percentages."
          />

          {daily.some(row =>
            row.engagement_rate !== null ||
            row.resolution_rate !== null
          ) ? (

            <div className="h-[300px] w-full">

              <ResponsiveContainer width="100%" height="100%">

                <LineChart data={daily}>

                  <CartesianGrid
                    stroke="#e2e8f0"
                    strokeDasharray="3 4"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="activity_date"
                    tickFormatter={day}
                    tick={tick}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />

                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={value => `${value}%`}
                    tick={tick}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip contentStyle={tooltipStyle} />

                  <Legend wrapperStyle={{ fontSize: 11 }} />

                  <Line
                    type="monotone"
                    dataKey="engagement_rate"
                    name="Engagement (%)"
                    stroke="#0d9488"
                    strokeWidth={2.5}
                    connectNulls={false}
                    dot={{ r: 2 }}
                  />

                  <Line
                    type="monotone"
                    dataKey="resolution_rate"
                    name="Resolution (%)"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    connectNulls={false}
                    dot={{ r: 2 }}
                  />

                </LineChart>

              </ResponsiveContainer>

            </div>

          ) : (

            <Empty message="No measured engagement or resolution rates." />

          )}

        </section>


        <section className={panel}>

          <Heading
            title="Employee Activity Trend"
            description="Daily verified employees with recorded agent activity."
          />

          {employees.length ? (

            <div className="h-[300px] w-full">

              <ResponsiveContainer width="100%" height="100%">

                <AreaChart data={employees}>

                  <CartesianGrid
                    stroke="#e2e8f0"
                    strokeDasharray="3 4"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="activity_date"
                    tickFormatter={day}
                    tick={tick}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={25}
                  />

                  <YAxis
                    allowDecimals={false}
                    tick={tick}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip contentStyle={tooltipStyle} />

                  <Area
                    type="monotone"
                    dataKey="active_employees"
                    name="Active employees"
                    stroke="#6366f1"
                    fill="#c7d2fe"
                    fillOpacity={0.6}
                    strokeWidth={2.5}
                  />

                </AreaChart>

              </ResponsiveContainer>

            </div>

          ) : (

            <Empty message="No employee activity available." />

          )}

        </section>

      </div>


      {/* Session outcomes and conversation channels */}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">

        <section className={panel}>

          <Heading
            title="Session Outcomes"
            description="Recorded session resolutions and other outcomes."
          />

          <Distribution rows={conversation.outcome_distribution} />

        </section>

        <section className={panel}>

          <Heading
            title="Conversation Channels"
            description="Conversation activity across available channels."
          />

          <Distribution
            rows={[...conversation.channel_distribution]
              .sort((a, b) => b.count - a.count)
              .slice(0, 8)}
          />

          <p className="mt-4 text-xs text-slate-500">
            Channel counts may overlap.
          </p>

        </section>

      </div>


      {/* Business and test classifications */}

      <section className={panel}>

        <Heading
          title="Conversation Classification"
          description="Business, test and unclassified conversations across the reporting scope."
        />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

          {[
            ["Business", mode.business_conversations],
            ["Test", mode.test_conversations],
            ["Unknown mode", mode.unknown_conversations],
            ["Conflicting mode", mode.conflicting_conversations],
          ].map(([label, value]) => (

            <div
              key={String(label)}
              className="rounded-xl border border-slate-100 bg-slate-50 p-4"
            >

              <p className="text-xs text-slate-500">
                {label}
              </p>

              <p className="mt-2 text-xl font-bold text-slate-900">
                {number(Number(value))}
              </p>

            </div>

          ))}

        </div>

        <p className="mt-3 text-xs text-slate-500">
          Classification includes all conversation modes.
          Selected dashboard mode: {data.mode}.
        </p>

      </section>


      {/* Weekly activity */}

      <section className={panel}>

        <Heading
          title="Week-by-Week Activity"
          description="Monday–Sunday conversation and engagement totals."
        />

        {!weekly.length ? (

          <Empty message="No weekly activity available." />

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full min-w-[700px] text-left text-sm">

              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="p-3 font-medium">Reporting week</th>
                  <th className="p-3 text-right font-medium">Days</th>
                  <th className="p-3 text-right font-medium">Conversations</th>
                  <th className="p-3 text-right font-medium">Sessions</th>
                  <th className="p-3 text-right font-medium">Engaged</th>
                  <th className="p-3 text-right font-medium">Resolved</th>
                </tr>
              </thead>

              <tbody>

                {weekly.map(week => (

                  <tr
                    key={week.week}
                    className="border-b border-slate-100 last:border-0"
                  >

                    <td className="whitespace-nowrap p-3 font-medium">
                      {day(week.firstDate)} – {day(week.lastDate)}
                    </td>

                    <td className="p-3 text-right">
                      {week.days}/7
                    </td>

                    <td className="p-3 text-right">
                      {number(week.conversations)}
                    </td>

                    <td className="p-3 text-right">
                      {number(week.sessions)}
                    </td>

                    <td className="p-3 text-right font-medium text-teal-700">
                      {number(week.engaged)}
                    </td>

                    <td className="p-3 text-right font-medium text-emerald-700">
                      {number(week.resolved)}
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </section>


      {/* Engagement insights */}

      <section className={panel}>

        <Heading
          title="Engagement Insights"
          description="Observations derived from the available records."
        />

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">

          {[
            {
              label: "Employee participation",
              text: `${number(data.overview.active_employees)} verified employees recorded activity.`,
            },
            {
              label: "Conversation depth",
              text: `Average messages per conversation: ${number(kpis.average_messages_per_conversation)}.`,
            },
            {
              label: "Identity attribution",
              text: `Conversation attribution: ${percent(data.employee_analytics.kpis.attribution_percentage)}.`,
            },
            {
              label: "Missing outcomes",
              text: `${number(kpis.no_outcome_sessions)} sessions have no recorded outcome. Missing outcomes are not failed resolutions.`,
            },
          ].map(item => (

            <div
              key={item.label}
              className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4"
            >

              <Info
                size={18}
                className="mt-0.5 shrink-0 text-blue-600"
              />

              <div>
                <h3 className="text-sm font-semibold text-slate-800">
                  {item.label}
                </h3>

                <p className="mt-1 text-xs leading-5 text-slate-600">
                  {item.text}
                </p>
              </div>

            </div>

          ))}

        </div>

      </section>

    </div>
  );
}