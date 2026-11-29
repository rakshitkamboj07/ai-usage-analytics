import { useState } from "react";

import {
  Lightbulb,
  CalendarDays,
  AlertCircle,
  Filter,
  ChevronDown,
  ClipboardList,
} from "lucide-react";

/* Recommendation Component */

import RecommendationItem from "./RecommendationItem";

/* Data Models */

import type {
  RecommendationsData,
  RecommendationPriority,
} from "./recommendations.types";

/* Temporary Development Data */

import {
  mockRecommendationsData,
} from "./recommendations.mock";

/* =========================================
   Recommendations Page Properties
   ========================================= */

interface RecommendationsProps {
  data?: RecommendationsData;
  isLoading?: boolean;
  error?: string | null;
}

/* Priority Filter Type */

type PriorityFilter =
  | "all"
  | RecommendationPriority;

/* =========================================
   AI Usage Pulse - Recommendations Page
   ========================================= */

export default function Recommendations({
  data = mockRecommendationsData,
  isLoading = false,
  error = null,
}: RecommendationsProps) {

  /* Filter State */

  const [priorityFilter, setPriorityFilter] =
    useState<PriorityFilter>("all");

  /* Dynamic Recommendation Counts */

  const totalRecommendations =
    data.recommendations.length;

  const highPriorityCount =
    data.recommendations.filter(
      (item) => item.priority === "high"
    ).length;

  /* Filter and Sort Recommendations */

  const filteredRecommendations =
    data.recommendations
      .filter(
        (item) =>
          priorityFilter === "all" ||
          item.priority === priorityFilter
      )
      .sort((a, b) => a.rank - b.rank);

  return (
    <section
      className="
        @container mx-auto w-full min-w-0
        max-w-[1920px] space-y-6 pb-6
      "
    >

      {/* =================================
          Page Header
          ================================= */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-4
        "
      >

        <div className="flex items-start gap-4">

          {/* Recommendations Icon */}

          <div
            className="
              flex h-11 w-11 shrink-0
              items-center justify-center
              rounded-xl bg-orange-100
              text-orange-600
            "
          >
            <Lightbulb size={23} />
          </div>

          {/* Page Heading */}

          <div>

            <p
              className="
                mb-1 text-[10px] font-semibold
                uppercase tracking-wider
                text-slate-600
              "
            >
              INFOCEPTS AI USAGE ANALYTICS
            </p>

            <h1
              className="
                text-xl font-bold tracking-tight
                text-slate-900 sm:text-2xl
              "
            >
              Recommendations
            </h1>

            <p
              className="
                mt-2 text-xs leading-relaxed
                text-slate-500 sm:text-sm
              "
            >
              Actionable insights to improve AI adoption
              and optimize license investment.
            </p>

          </div>

        </div>

        {/* Reporting Period */}

        {!isLoading && !error && (
          <div
            className="
              flex h-10 items-center gap-2
              rounded-lg border border-[#D7E0ED]
              bg-white px-4 text-xs
              font-medium text-slate-700 shadow-sm
            "
          >
            <CalendarDays
              size={16}
              className="text-slate-500"
            />

            {data.reportingPeriod}
          </div>
        )}

      </div>

      {/* =================================
          Loading State
          ================================= */}

      {isLoading && (
        <div
          role="status"
          className="space-y-4"
        >

          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div
              key={item}
              className="
                h-[110px] animate-pulse
                rounded-xl bg-slate-200
              "
            />
          ))}

          <span className="sr-only">
            Loading recommendations.
          </span>

        </div>
      )}

      {/* =================================
          Error State
          ================================= */}

      {!isLoading && error && (
        <div
          role="alert"
          className="
            flex items-start gap-3
            rounded-xl border border-red-200
            bg-red-50 p-5 text-red-700
          "
        >

          <AlertCircle
            size={20}
            className="shrink-0"
          />

          <div>

            <h2 className="text-sm font-semibold">
              Unable to load recommendations
            </h2>

            <p className="mt-1 text-xs">
              {error}
            </p>

          </div>

        </div>
      )}

      {/* =================================
          Main Recommendations Content
          ================================= */}

      {!isLoading && !error && (
        <>

          {/* Illustrative Data Notice */}

          {data.isIllustrative && (
            <p className="text-xs text-amber-700">
              Illustrative development data — not live recommendations.
            </p>
          )}

          {/* =================================
              Recommendation Summary and Filter
              ================================= */}

          <div
            className="
              flex flex-wrap items-center
              justify-between gap-3
              rounded-xl border border-[#D7E0ED]
              bg-white px-4 py-3 shadow-sm
            "
          >

            {/* Dynamic Summary */}

            <div
              className="
                flex flex-wrap items-center gap-3
              "
            >

              <ClipboardList
                size={18}
                className="text-[#0E7078]"
              />

              <span
                className="
                  text-xs font-semibold
                  text-slate-700 sm:text-sm
                "
              >
                {totalRecommendations} Recommendations
              </span>

              <span
                className="
                  rounded-md border border-amber-200
                  bg-amber-50 px-2 py-1
                  text-[10px] font-semibold
                  text-amber-700
                "
              >
                {highPriorityCount} High Priority
              </span>

            </div>

            {/* Priority Filter */}

            <div
              className="
                relative flex h-9 items-center
                rounded-lg border border-slate-200
                bg-white
              "
            >

              <Filter
                size={14}
                className="
                  pointer-events-none absolute
                  left-3 text-slate-500
                "
              />

              <select
                value={priorityFilter}
                onChange={(event) =>
                  setPriorityFilter(
                    event.target.value as PriorityFilter
                  )
                }
                aria-label="Filter recommendations by priority"
                className="
                  h-full cursor-pointer
                  appearance-none rounded-lg
                  bg-transparent pl-9 pr-8
                  text-xs font-medium text-slate-700
                "
              >

                <option value="all">
                  All Priorities
                </option>

                <option value="high">
                  High Priority
                </option>

                <option value="medium">
                  Medium Priority
                </option>

                <option value="low">
                  Low Priority
                </option>

              </select>

              <ChevronDown
                size={14}
                className="
                  pointer-events-none absolute
                  right-2 text-slate-500
                "
              />

            </div>

          </div>

          {/* =================================
              Dynamic Recommendation Cards
              ================================= */}

          {filteredRecommendations.length > 0 ? (

            <div className="space-y-4">

              {filteredRecommendations.map(
                (recommendation) => (

                  <RecommendationItem
                    key={recommendation.id}
                    recommendation={recommendation}
                  />

                )
              )}

            </div>

          ) : (

            /* Empty State */

            <div
              className="
                flex min-h-[200px] flex-col
                items-center justify-center
                rounded-xl border border-[#D7E0ED]
                bg-white p-6 text-center shadow-sm
              "
            >

              <div
                className="
                  mb-3 flex h-12 w-12
                  items-center justify-center
                  rounded-full bg-slate-100
                  text-slate-400
                "
              >
                <Lightbulb size={24} />
              </div>

              <h2
                className="
                  text-sm font-semibold text-slate-800
                "
              >
                No recommendations available
              </h2>

              <p
                className="
                  mt-2 text-xs text-slate-500
                "
              >
                No recommendations match the
                selected priority.
              </p>

              {priorityFilter !== "all" && (
                <button
                  type="button"
                  onClick={() =>
                    setPriorityFilter("all")
                  }
                  className="
                    mt-4 rounded-lg bg-blue-600
                    px-4 py-2 text-xs font-medium
                    text-white hover:bg-blue-700
                  "
                >
                  Clear Filter
                </button>
              )}

            </div>

          )}

          {/* Recommendation Count */}

          <p
            className="
              text-right text-xs text-slate-500
            "
          >
            Showing {filteredRecommendations.length}
            {" "}of {totalRecommendations}
            {" "}recommendations
          </p>

        </>
      )}

    </section>
  );
}