
import { useState } from "react";

import {
  ClipboardCheck,
  TriangleAlert,
  ShoppingCart,
  ArrowLeftRight,
  Wallet,
  Info,
  ChevronDown,
  ChevronUp,
  CircleCheck,
} from "lucide-react";

import type {
  OptimizationAction,
  OptimizationPriority,
  OptimizationActionCategory,
} from "../seatOptimization.types";

interface Props {
  readonly data: readonly OptimizationAction[];
  readonly dataAvailable: boolean;
}

type PriorityFilter = "all" | OptimizationPriority;

const priorityConfig = {
  high: {
    label: "High priority",
    color: "text-red-700",
    background: "bg-red-50",
    border: "border-l-red-500",
  },
  medium: {
    label: "Medium priority",
    color: "text-amber-700",
    background: "bg-amber-50",
    border: "border-l-amber-500",
  },
  low: {
    label: "Low priority",
    color: "text-blue-700",
    background: "bg-blue-50",
    border: "border-l-blue-500",
  },
} as const;

const categoryIcons: Record<
  OptimizationActionCategory,
  typeof Info
> = {
  capacity: TriangleAlert,
  redistribution: ArrowLeftRight,
  procurement: ShoppingCart,
  pricing: Wallet,
  financial: Wallet,
};

const priorityOrder = {
  high: 0,
  medium: 1,
  low: 2,
};

export default function OptimizationActionCenter({
  data,
  dataAvailable,
}: Props) {

  const [filter, setFilter] =
    useState<PriorityFilter>("all");

  const [expandedId, setExpandedId] =
    useState<string | null>(null);

  const filters: readonly PriorityFilter[] = [
    "all",
    "high",
    "medium",
    "low",
  ];

  const actions = [...data]
    .filter(
      action =>
        filter === "all" ||
        action.priority === filter,
    )
    .sort(
      (a, b) =>
        priorityOrder[a.priority] -
        priorityOrder[b.priority],
    );

  function getCount(priority: PriorityFilter): number {
    return priority === "all"
      ? data.length
      : data.filter(
          action => action.priority === priority,
        ).length;
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">

      {/* Header */}

      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">

        <div className="flex items-start gap-3">

          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <ClipboardCheck size={20} />
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Optimization Action Center
            </h2>

            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Prioritized management actions based on
              validated license inventory and capacity assessments.
            </p>
          </div>

        </div>

        {dataAvailable && (
          <span className="text-xs font-medium text-slate-500">
            {data.length} findings
          </span>
        )}

      </div>

      {!dataAvailable ? (

        <div className="flex min-h-[160px] flex-col items-center justify-center gap-2 p-6 text-center">

          <Info
            size={26}
            className="text-slate-300"
          />

          <p className="text-sm font-medium text-slate-600">
            Optimization assessment unavailable
          </p>

          <p className="text-xs text-slate-400">
            A validated license inventory is required
            to generate recommendations.
          </p>

        </div>

      ) : (

        <>

          {/* Priority filters */}

          <div className="flex flex-wrap gap-2 border-b border-slate-100 px-5 py-4">

            {filters.map(priority => (

              <button
                key={priority}
                type="button"
                aria-pressed={filter === priority}
                onClick={() => {
                  setFilter(priority);
                  setExpandedId(null);
                }}
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                  filter === priority
                    ? "border-teal-200 bg-teal-50 text-teal-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >

                {priority === "all"
                  ? "All actions"
                  : priorityConfig[priority].label}

                <span className="ml-2 tabular-nums">
                  {getCount(priority)}
                </span>

              </button>

            ))}

          </div>

          {/* Recommended actions */}

          {actions.length === 0 ? (

            <div className="flex min-h-[140px] flex-col items-center justify-center gap-2 p-6 text-center">

              <CircleCheck
                size={26}
                className="text-teal-500"
              />

              <p className="text-sm font-medium text-slate-600">
                No findings in this category
              </p>

              <p className="text-xs text-slate-400">
                No matching actions were generated
                by the current optimization rules.
              </p>

            </div>

          ) : (

            <div className="space-y-3 p-5">

              {actions.map(action => {

                const config =
                  priorityConfig[action.priority];

                const Icon =
                  categoryIcons[action.category];

                const expanded =
                  expandedId === action.id;

                return (
                  <article
                    key={action.id}
                    className={`overflow-hidden rounded-lg border border-slate-200 border-l-4 ${config.border}`}
                  >

                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() =>
                        setExpandedId(
                          expanded ? null : action.id,
                        )
                      }
                      className="flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-slate-50"
                    >

                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${config.background} ${config.color}`}>
                        <Icon size={18} />
                      </div>

                      <div className="min-w-0 flex-1">

                        <div className="flex flex-wrap items-center gap-2">

                          <h3 className="text-sm font-semibold text-slate-800">
                            {action.title}
                          </h3>

                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${config.background} ${config.color}`}>
                            {config.label}
                          </span>

                        </div>

                        <p className="mt-1 text-xs text-slate-500">
                          {action.description.replace(/_/g, " ")}
                        </p>

                        <p className="mt-2 text-xs font-medium leading-relaxed text-slate-700">
                          {action.evidence}
                        </p>

                      </div>

                      {expanded ? (
                        <ChevronUp
                          size={17}
                          className="shrink-0 text-slate-400"
                        />
                      ) : (
                        <ChevronDown
                          size={17}
                          className="shrink-0 text-slate-400"
                        />
                      )}

                    </button>

                    {expanded && (

                      <div className="border-t border-slate-100 bg-slate-50/60 p-4">

                        <h4 className="text-xs font-semibold text-slate-800">
                          Recommended next action
                        </h4>

                        <p className="mt-2 text-xs leading-relaxed text-slate-600">
                          {action.recommendedAction}
                        </p>

                        {action.requiresManualReview && (

                          <div className="mt-3 flex items-start gap-2">

                            <Info
                              size={14}
                              className="mt-0.5 shrink-0 text-blue-600"
                            />

                            <p className="text-[11px] leading-relaxed text-slate-500">
                              Manual verification and appropriate
                              approval are required before making
                              license or procurement changes.
                            </p>

                          </div>

                        )}

                      </div>

                    )}

                  </article>
                );
              })}

            </div>

          )}

        </>

      )}

      {/* Methodology */}

      <div className="flex items-start gap-2 border-t border-slate-100 px-5 py-4">

        <Info
          size={15}
          className="mt-0.5 shrink-0 text-slate-400"
        />

        <p className="text-[11px] leading-relaxed text-slate-500">
          Recommendations are generated dynamically from
          validated inventory and predefined optimization rules.
          All actions are advisory. No automatic license
          reassignment, removal or procurement is performed.
        </p>

      </div>

    </section>
  );
}
