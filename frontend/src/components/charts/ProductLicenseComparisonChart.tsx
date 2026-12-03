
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
  ProductLicenseComparisonData,
} from "../../features/dashboard/dashboard.charts.mapper";

interface ProductLicenseComparisonChartProps {
  readonly report: ProductLicenseComparisonData;
  readonly isLoading?: boolean;
}

const numberFormatter = new Intl.NumberFormat("en-US");

export default function ProductLicenseComparisonChart({
  report,
  isLoading = false,
}: ProductLicenseComparisonChartProps) {
  const { items, snapshotDate, unavailableReason } = report;

  const hasData =
    !isLoading &&
    unavailableReason === null &&
    snapshotDate !== null &&
    items.length > 0;

  const chartData = hasData
    ? items.map((item) => ({
        ...item,
        shortName:
          item.productId === "paid_copilot"
            ? "Copilot"
            : "Teams Premium",
      }))
    : [];

  return (
    <section
      aria-label="Product License Comparison"
      aria-busy={isLoading}
      className="
        flex h-full min-h-[340px] min-w-0 flex-col
        rounded-xl border border-[#D7E0ED]
        bg-white p-4 shadow-sm
      "
    >
      <header className="mb-4">
        <h3 className="text-[15px] font-semibold text-[#0F172A]">
          Product License Comparison
        </h3>

        <p className="mt-1 text-xs text-slate-500">
          Enabled versus consumed license seats
        </p>

        {hasData && (
          <p className="mt-1 text-[11px] text-slate-400">
            Inventory snapshot: {snapshotDate}
          </p>
        )}
      </header>

      {hasData ? (
        <>
          <div className="h-[220px] min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{
                  top: 10,
                  right: 8,
                  left: -15,
                  bottom: 5,
                }}
                barGap={5}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />

                <XAxis
                  dataKey="shortName"
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />

                <YAxis
                  allowDecimals={false}
                  domain={[0, "auto"]}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />

                <Tooltip
                  cursor={{ fill: "#F1F5F9" }}
                  contentStyle={{
                    borderRadius: 8,
                    border: "1px solid #E2E8F0",
                    fontSize: 12,
                  }}
                />

                <Legend
                  iconType="circle"
                  wrapperStyle={{ fontSize: 11 }}
                />

                <Bar
                  dataKey="enabledSeats"
                  name="Enabled Seats"
                  fill="#2563EB"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={38}
                  isAnimationActive={false}
                />

                <Bar
                  dataKey="consumedSeats"
                  name="Consumed Seats"
                  fill="#0D9488"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={38}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 space-y-3">
            {items.map((item) => (
              <div
                key={item.productId}
                className="rounded-lg bg-slate-50 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-600">
                    {item.productName}
                  </span>

                  <span className="text-sm font-semibold text-[#0F172A]">
                    {item.allocationPercent === null
                      ? "Unavailable"
                      : `${item.allocationPercent.toFixed(2)}%`}
                  </span>
                </div>

                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[#0D9488]"
                    style={{
                      width: `${Math.min(
                        100,
                        item.allocationPercent ?? 0,
                      )}%`,
                    }}
                  />
                </div>

                <div className="mt-2 flex flex-wrap justify-between gap-1 text-[11px] text-slate-500">
                  <span>
                    Available:{" "}
                    {numberFormatter.format(item.availableSeats)}
                  </span>

                  <span
                    className={
                      item.overallocatedSeats > 0
                        ? "font-medium text-amber-700"
                        : ""
                    }
                  >
                    Overallocated:{" "}
                    {numberFormatter.format(item.overallocatedSeats)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-3 text-[10px] leading-relaxed text-slate-500">
            Seat allocation is not active employee usage.
            Available and overallocated seats are calculated
            separately for each reported SKU.
          </p>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 text-center">
          <p className="text-sm font-medium text-slate-600">
            {isLoading ? "Loading analytics..." : "Data unavailable"}
          </p>

          <p className="mt-2 text-xs text-slate-500">
            {isLoading
              ? "Retrieving product license inventory."
              : unavailableReason ??
                "A valid product inventory snapshot is required."}
          </p>
        </div>
      )}
    </section>
  );
}
