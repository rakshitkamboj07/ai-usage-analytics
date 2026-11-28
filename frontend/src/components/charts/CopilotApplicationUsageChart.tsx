
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList,
  ResponsiveContainer,
} from "recharts";

import type {
  ApplicationUsageItem,
} from "../../types/employeeAnalytics.types";

/* =========================================
   Component Props
   ========================================= */

interface CopilotApplicationUsageChartProps {
  data: ApplicationUsageItem[];
  isIllustrative?: boolean;
}

/* =========================================
   AI Usage Pulse - Application Usage Chart
   ========================================= */

export default function CopilotApplicationUsageChart({
  data,
  isIllustrative = false,
}: CopilotApplicationUsageChartProps) {

  /* Validate Incoming Data */

  const isValidData = data.every(
    (item) =>
      Number.isSafeInteger(item.activeUsers) &&
      item.activeUsers >= 0
  );

  const chartData = isValidData ? data : [];

  /* Dynamic Number Formatter */

  const formatNumber = (value: number) =>
    value.toLocaleString("en-US");

  return (
    <section
      className="
        flex h-full min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4
        shadow-[0_2px_5px_rgba(15,23,42,0.05)]
      "
    >

      {/* =================================
          Chart Heading
          ================================= */}

      <div
        className="
          mb-4 flex flex-wrap
          items-start justify-between gap-2
        "
      >
        <div>
          <h2 className="text-[15px] font-bold text-slate-900">
            Copilot Usage by Application
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Active users across Microsoft 365 applications
          </p>
        </div>

        {isIllustrative && (
          <span
            className="
              rounded-md border border-amber-200
              bg-amber-50 px-2 py-1
              text-[10px] font-medium
              text-amber-700
            "
          >
            Illustrative
          </span>
        )}
      </div>

      {/* =================================
          Dynamic Application Usage Chart
          ================================= */}

      {chartData.length === 0 ? (

        <div
          className="
            flex min-h-[250px] flex-1
            items-center justify-center
            text-center text-sm text-slate-500
          "
        >
          {!isValidData
            ? "Application usage data is invalid."
            : "No application usage data available."}
        </div>

      ) : (

        <div
          className="
            w-full min-w-0 flex-1
            overflow-x-auto
          "
        >

          <div
            className="h-[250px] w-full"
            style={{
              minWidth: Math.max(
                300,
                chartData.length * 85
              ),
            }}
          >

            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <BarChart
                data={chartData}
                barCategoryGap="25%"
                margin={{
                  top: 20,
                  right: 12,
                  left: 0,
                  bottom: 5,
                }}
              >

                {/* Horizontal Grid Lines */}

                <CartesianGrid
                  vertical={false}
                  stroke="#E2E8F0"
                />

                {/* Application Labels */}

                <XAxis
                  dataKey="applicationName"
                  tickLine={false}
                  axisLine={{
                    stroke: "#CBD5E1",
                  }}
                  tickMargin={10}
                  interval={0}
                  height={35}
                  tick={{
                    fontSize: 11,
                    fill: "#475569",
                  }}
                  tickFormatter={(value) =>
                    String(value).length > 14
                      ? `${String(value).slice(0, 12)}...`
                      : String(value)
                  }
                />

                {/* Dynamic Active Users Axis */}

                <YAxis
                  domain={[0, "auto"]}
                  allowDecimals={false}
                  tickCount={5}
                  tickLine={false}
                  axisLine={false}
                  width={45}
                  tick={{
                    fontSize: 11,
                    fill: "#64748B",
                  }}
                  tickFormatter={(value) =>
                    formatNumber(Number(value))
                  }
                />

                {/* Interactive Tooltip */}

                <Tooltip
                  cursor={{
                    fill: "#F1F5F9",
                  }}
                  formatter={(value) => [
                    formatNumber(Number(value)),
                    "Active Users",
                  ]}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #D7E0ED",
                    borderRadius: "8px",
                    padding: "8px 12px",
                    fontSize: "12px",
                    boxShadow:
                      "0 4px 15px rgba(15,23,42,0.08)",
                  }}
                />

                {/* Dynamic Application Bars */}

                <Bar
                  dataKey="activeUsers"
                  name="Active Users"
                  fill="#2563EB"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={65}
                  animationDuration={700}
                >

                  {/* Dynamic Value Labels */}

                  <LabelList
                    dataKey="activeUsers"
                    position="top"
                    fill="#0F172A"
                    fontSize={11}
                    fontWeight={600}
                    formatter={(value) =>
                      formatNumber(Number(value))
                    }
                  />

                </Bar>

              </BarChart>
            </ResponsiveContainer>

          </div>
        </div>
      )}

      {/* =================================
          Application Usage Information
          ================================= */}

      <div
        className="
          mt-3 border-t border-slate-100
          pt-3 text-[11px] text-slate-500
        "
      >
        Users may appear in multiple applications.
        Application-level counts are not additive
        measures of unique users.
      </div>

    </section>
  );
}
