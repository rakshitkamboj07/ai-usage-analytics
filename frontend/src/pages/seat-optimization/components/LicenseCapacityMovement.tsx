
import { useState } from "react";

import {
  Activity,
  Info,
  TrendingUp,
  TrendingDown,
  Minus,
  CalendarDays,
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ReferenceArea,
} from "recharts";

import type {
  ProductCapacityMovement,
} from "../seatOptimizationHistory.types";

interface Props {
  readonly data: readonly ProductCapacityMovement[];
}

type Metric = "available" | "overallocated";

function productStyle(
  product: ProductCapacityMovement,
) {
  if (product.productCategory === "paid_copilot") {
    return {
      color: "#2563EB",
      dash: "0",
      radius: 3,
    };
  }

  if (
    product.toolName.toLowerCase().includes("departments")
  ) {
    return {
      color: "#0D9488",
      dash: "5 4",
      radius: 5,
    };
  }

  return {
    color: "#7C3AED",
    dash: "0",
    radius: 4,
  };
}

function productName(name: string): string {
  return name.replace(/_/g, " ");
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

export default function LicenseCapacityMovement({
  data,
}: Props) {

  const [metric, setMetric] =
    useState<Metric>("available");

  const [selectedProduct, setSelectedProduct] =
    useState("all");

  const products = data.filter(
    product => product.observations.length > 0,
  );

  const resolvedProduct =
    selectedProduct === "all" ||
    products.some(
      product => String(product.toolId) === selectedProduct,
    )
      ? selectedProduct
      : "all";

  const visibleProducts = products.filter(
    product =>
      resolvedProduct === "all" ||
      String(product.toolId) === resolvedProduct,
  );

  const observedDates = [
    ...new Set(
      visibleProducts.flatMap(product =>
        product.observations.map(
          row => row.snapshotDate,
        ),
      ),
    ),
  ].sort();

  const firstDate = observedDates[0];

  const lastDate =
    observedDates[observedDates.length - 1];

  const chartDates: string[] = [];

  if (firstDate && lastDate) {

    for (
      let timestamp = Date.parse(firstDate);
      timestamp <= Date.parse(lastDate);
      timestamp += 86_400_000
    ) {
      chartDates.push(
        new Date(timestamp)
          .toISOString()
          .slice(0, 10),
      );
    }
  }

  const observedDateSet = new Set(observedDates);

  const missingDates = chartDates.filter(
    date => !observedDateSet.has(date),
  );

  const chartData = chartDates.map(date => {

    const row: Record<
      string,
      string | number | null
    > = { date };

    for (const product of visibleProducts) {

      const observation =
        product.observations.find(
          item => item.snapshotDate === date,
        );

      row[`product_${product.toolId}`] =
        observation
          ? metric === "available"
            ? observation.availableSeats
            : observation.overallocatedSeats
          : null;
    }

    return row;
  });

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">

      {/* Header */}

      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 p-5">

        <div className="flex items-start gap-3">

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
            <Activity size={20} />
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">
              License Capacity Movement
            </h2>

            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Compare historical spare capacity and
              allocation exceptions across license products.
            </p>
          </div>

        </div>

        <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">

          {(["available", "overallocated"] as const).map(
            option => (

              <button
                key={option}
                type="button"
                aria-pressed={metric === option}
                onClick={() => setMetric(option)}
                className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  metric === option
                    ? "bg-white text-violet-700 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {option === "available"
                  ? "Spare capacity"
                  : "Overallocation"}
              </button>

            ),
          )}

        </div>

      </div>

      {products.length === 0 ? (

        <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 p-6 text-center">

          <Activity size={28} className="text-slate-300" />

          <p className="text-sm font-medium text-slate-600">
            Historical capacity movement unavailable
          </p>

          <p className="text-xs text-slate-400">
            Validated inventory snapshots are required.
          </p>

        </div>

      ) : (

        <>

          {/* Product selection */}

          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-100 px-5 py-4">

            <div>
              <h3 className="text-sm font-semibold text-slate-800">
                {metric === "available"
                  ? "Historical available seats"
                  : "Historical overallocated seats"}
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                {observedDates.length} recorded snapshot dates
              </p>
            </div>

            <div className="w-full sm:w-[260px]">

              <label
                htmlFor="capacity-movement-product"
                className="mb-1.5 block text-[11px] font-medium text-slate-500"
              >
                License product
              </label>

              <select
                id="capacity-movement-product"
                value={resolvedProduct}
                onChange={event =>
                  setSelectedProduct(event.target.value)
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-violet-500"
              >

                <option value="all">
                  All license products
                </option>

                {products.map(product => (

                  <option
                    key={product.toolId}
                    value={String(product.toolId)}
                  >
                    {productName(product.toolName)}
                  </option>

                ))}

              </select>

            </div>

          </div>

          {/* Historical chart */}

          <div className="p-5">

            <div className="h-[330px] min-w-0">

              <ResponsiveContainer
                width="100%"
                height="100%"
              >

                <LineChart
                  data={chartData}
                  margin={{
                    top: 15,
                    right: 20,
                    left: 0,
                    bottom: 10,
                  }}
                >

                  <CartesianGrid
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="date"
                    tickFormatter={formatDate}
                    tick={{
                      fontSize: 11,
                      fill: "#64748B",
                    }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={25}
                    padding={{ left: 12, right: 12 }}
                  />

                  <YAxis
                    allowDecimals={false}
                    domain={[0, (maximum: number) =>
                      Math.max(1, maximum)
                    ]}
                    tick={{
                      fontSize: 11,
                      fill: "#64748B",
                    }}
                    axisLine={false}
                    tickLine={false}
                    width={45}
                  />

                  {missingDates.map(date => (

                    <ReferenceArea
                      key={date}
                      x1={date}
                      x2={date}
                      fill="#94A3B8"
                      fillOpacity={0.12}
                      stroke="#CBD5E1"
                      strokeDasharray="3 3"
                      strokeOpacity={0.7}
                    />

                  ))}

                  <Tooltip
                    filterNull={false}
                    content={({ active, label }) => {

                      if (!active || typeof label !== "string") {
                        return null;
                      }

                      return (
                        <div className="min-w-[230px] rounded-lg border border-slate-200 bg-white p-3 shadow-lg">

                          <p className="mb-3 text-xs font-semibold text-slate-800">
                            {formatDate(label)}
                          </p>

                          <div className="space-y-2.5">

                            {visibleProducts.map(product => {

                              const observation =
                                product.observations.find(
                                  row => row.snapshotDate === label,
                                );

                              const value = observation
                                ? metric === "available"
                                  ? observation.availableSeats
                                  : observation.overallocatedSeats
                                : null;

                              return (
                                <div
                                  key={product.toolId}
                                  className="flex items-center justify-between gap-4 text-[11px]"
                                >

                                  <span className="flex items-center gap-2 text-slate-600">

                                    <span
                                      className="h-2 w-2 shrink-0 rounded-full"
                                      style={{
                                        backgroundColor:
                                          productStyle(product).color,
                                      }}
                                    />

                                    {productName(product.toolName)}

                                  </span>

                                  <span className="font-semibold tabular-nums text-slate-800">

                                    {value === null
                                      ? "Not recorded"
                                      : `${formatCount(value)} seats`}

                                  </span>

                                </div>
                              );
                            })}

                          </div>

                        </div>
                      );
                    }}
                  />

                  <Legend
                    wrapperStyle={{
                      fontSize: 11,
                      paddingTop: 15,
                    }}
                  />

                  {visibleProducts.map(product => {

                    const style = productStyle(product);

                    return (
                      <Line
                        key={product.toolId}
                        type="linear"
                        dataKey={`product_${product.toolId}`}
                        name={productName(product.toolName)}
                        stroke={style.color}
                        strokeWidth={2.5}
                        strokeDasharray={style.dash}
                        connectNulls={false}
                        isAnimationActive={false}
                        dot={{
                          r: style.radius,
                          strokeWidth: 1.5,
                          fill: "white",
                        }}
                        activeDot={{
                          r: 6,
                        }}
                      />
                    );
                  })}

                </LineChart>

              </ResponsiveContainer>

            </div>

            {missingDates.length > 0 && (

              <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-500">

                <span className="h-3 w-3 rounded-sm border border-dashed border-slate-300 bg-slate-100" />

                Missing inventory snapshot dates

              </div>

            )}

          </div>

          {/* Observation coverage */}

          <div className="grid gap-3 border-t border-slate-100 p-5 sm:grid-cols-3">

            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">

              <p className="text-xs text-slate-500">
                Recorded snapshot dates
              </p>

              <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
                {observedDates.length}
              </p>

            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">

              <p className="text-xs text-slate-500">
                Missing dates within observed span
              </p>

              <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
                {missingDates.length}
              </p>

            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">

              <p className="text-xs text-slate-500">
                Latest recorded snapshot
              </p>

              <div className="mt-2 flex items-center gap-2">

                <CalendarDays
                  size={19}
                  className="text-teal-600"
                />

                <p className="text-xl font-semibold text-slate-900">
                  {lastDate
                    ? formatDate(lastDate)
                    : "Unavailable"}
                </p>

              </div>

            </div>

          </div>

          {/* Product movement summary */}

          <div className="border-t border-slate-100 p-5">

            <h3 className="mb-4 text-sm font-semibold text-slate-800">
              Spare Capacity Movement by Product
            </h3>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">

              {data.filter(
                product =>
                  resolvedProduct === "all" ||
                  String(product.toolId) === resolvedProduct,
              ).map(product => {

                const change = product.capacityChange;

                const latest =
                  product.observations[
                    product.observations.length - 1
                  ];

                const DirectionIcon =
                  change === null
                    ? Info
                    : change > 0
                      ? TrendingUp
                      : change < 0
                        ? TrendingDown
                        : Minus;

                const directionColor =
                  change === null
                    ? "text-slate-400"
                    : change > 0
                      ? "text-emerald-700"
                      : change < 0
                        ? "text-amber-700"
                        : "text-slate-600";

                return (
                  <article
                    key={product.toolId}
                    className="rounded-lg border border-slate-200 p-4"
                  >

                    <div className="flex items-center gap-2">

                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            productStyle(product).color,
                        }}
                      />

                      <h4 className="text-xs font-semibold text-slate-800">
                        {productName(product.toolName)}
                      </h4>

                    </div>

                    <div className={`mt-4 flex items-center gap-2 ${directionColor}`}>

                      <DirectionIcon size={21} />

                      <span className="text-2xl font-semibold tabular-nums">

                        {change === null
                          ? "—"
                          : `${change > 0 ? "+" : ""}${formatCount(change)}`}

                      </span>

                      {change !== null && (
                        <span className="text-xs">seats</span>
                      )}

                    </div>

                    <p className="mt-2 text-xs text-slate-500">
                      {change === null
                        ? "Insufficient observations"
                        : change > 0
                          ? "Net increase in spare capacity"
                          : change < 0
                            ? "Net decline in spare capacity"
                            : "No net change in spare capacity"}
                    </p>

                    <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">

                      <div>

                        <p className="text-[10px] text-slate-500">
                          Latest spare seats
                        </p>

                        <p className="mt-1 text-lg font-semibold tabular-nums text-slate-800">
                          {latest
                            ? formatCount(latest.availableSeats)
                            : "—"}
                        </p>

                      </div>

                      <div>

                        <p className="text-[10px] text-slate-500">
                          Latest overallocation
                        </p>

                        <p className={`mt-1 text-lg font-semibold tabular-nums ${
                          latest && latest.overallocatedSeats > 0
                            ? "text-amber-700"
                            : "text-slate-800"
                        }`}>
                          {latest
                            ? formatCount(latest.overallocatedSeats)
                            : "—"}
                        </p>

                      </div>

                    </div>

                    <p className="mt-3 text-[11px] text-slate-500">
                      {product.observedDays} of{" "}
                      {product.requestedDays} days observed
                    </p>

                    <p className="mt-1 text-[10px] text-slate-400">
                      Movement: first to latest observation
                    </p>

                  </article>
                );
              })}

            </div>

          </div>

        </>

      )}

      {/* Data limitations */}

      <div className="flex items-start gap-2 border-t border-slate-100 px-5 py-4">

        <Info
          size={15}
          className="mt-0.5 shrink-0 text-slate-400"
        />

        <p className="text-[11px] leading-relaxed text-slate-500">
          Historical movement is based on recorded Microsoft
          Graph inventory snapshots. Missing dates remain
          gaps and are not converted to zero. Coverage
          statistics above describe the selected products
          between their first and latest recorded dates.
          Select individual products to inspect overlapping
          values. Historical capacity does not establish
          future demand or recoverable licenses.
        </p>

      </div>

    </section>
  );
}
