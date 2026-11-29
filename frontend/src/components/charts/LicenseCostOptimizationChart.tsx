
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

import type {
  LicenseCostItem,
} from "../../types/licenseAnalytics.types";

/* =========================================
   Component Props
   ========================================= */

interface LicenseCostOptimizationChartProps {
  data: LicenseCostItem[];
  currency?: string;
  isIllustrative?: boolean;
}

/* =========================================
   License Cost Optimization Chart
   ========================================= */

export default function LicenseCostOptimizationChart({
  data,
  currency = "USD",
  isIllustrative = false,
}: LicenseCostOptimizationChartProps) {

  /* Sort Data Chronologically */

  const chartData = [...data].sort(
    (a, b) => a.period.localeCompare(b.period)
  );

  /* Dynamic Currency Formatter */

  const currencyFormatter = new Intl.NumberFormat(
    "en-US",
    {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }
  );

  const compactCurrencyFormatter =
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    });

  /* Format Reporting Period */

  const formatPeriod = (period: string) => {

    const date = new Date(`${period}-01T00:00:00Z`);

    if (Number.isNaN(date.getTime())) {
      return period;
    }

    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    }).format(date);
  };

  const hasSavingsData = chartData.some(
    (item) => item.potentialSavings !== null
  );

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
            License Cost Optimization
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Monthly license costs and potential savings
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
          Dynamic Grouped Bar Chart
          ================================= */}

      <div className="h-[244px] w-full min-w-0">

        {chartData.length === 0 ? (

          <div
            className="
              flex h-full items-center
              justify-center text-center
              text-sm text-slate-500
            "
          >
            No license cost data available.
          </div>

        ) : (

          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <BarChart
              data={chartData}
              barGap={4}
              barCategoryGap="20%"
              margin={{
                top: 5,
                right: 10,
                left: 0,
                bottom: 5,
              }}
            >

              {/* Grid Lines */}

              <CartesianGrid
                vertical={false}
                stroke="#E2E8F0"
              />

              {/* Dynamic Month Labels */}

              <XAxis
                dataKey="period"
                tickFormatter={formatPeriod}
                tick={{
                  fontSize: 10,
                  fill: "#475569",
                }}
                axisLine={{
                  stroke: "#CBD5E1",
                }}
                tickLine={false}
                tickMargin={8}
                minTickGap={10}
              />

              {/* Dynamic Currency Axis */}

              <YAxis
                domain={[0, "auto"]}
                tickFormatter={(value) =>
                  compactCurrencyFormatter.format(
                    Number(value)
                  )
                }
                tick={{
                  fontSize: 10,
                  fill: "#64748B",
                }}
                axisLine={false}
                tickLine={false}
                width={55}
              />

              {/* Interactive Tooltip */}

              <Tooltip
                cursor={{
                  fill: "#F1F5F9",
                }}
                labelFormatter={(label) =>
                  formatPeriod(String(label))
                }
                formatter={(value, name) => [
                  value == null
                    ? "Not available"
                    : currencyFormatter.format(Number(value)),
                  name,
                ]}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #D7E0ED",
                  borderRadius: "8px",
                  padding: "8px 12px",
                  fontSize: "12px",
                }}
              />

              {/* Chart Legend */}

              <Legend
                verticalAlign="top"
                align="right"
                iconType="square"
                iconSize={9}
                wrapperStyle={{
                  fontSize: "10px",
                  paddingBottom: "12px",
                }}
              />

              {/* Monthly License Cost */}

              <Bar
                dataKey="monthlyCost"
                name={`Monthly Cost (${currency})`}
                fill="#2563EB"
                radius={[4, 4, 0, 0]}
                maxBarSize={38}
                animationDuration={700}
              />

              {/* Potential License Savings */}

              <Bar
                dataKey="potentialSavings"
                name={`Potential Savings (${currency})`}
                fill="#0D9488"
                radius={[4, 4, 0, 0]}
                maxBarSize={38}
                animationDuration={700}
              />

            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* =================================
          Cost Data Information
          ================================= */}

      {chartData.length > 0 && (
        <div
          className="
            mt-3 border-t border-slate-100
            pt-3 text-[11px] text-slate-500
          "
        >
          {isIllustrative
            ? "Illustrative costs. Actual contract pricing is required."
            : !hasSavingsData
              ? "Potential savings data is not available."
              : "Potential savings are estimates, not realized savings."}
        </div>
      )}

    </section>
  );
}
