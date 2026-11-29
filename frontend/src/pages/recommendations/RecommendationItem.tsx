import {
  ShieldCheck,
  Armchair,
  TrendingUp,
  GraduationCap,
  UsersRound,
  Wallet,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import type {
  Recommendation,
  RecommendationCategory,
  RecommendationPriority,
} from "./recommendations.types";

/* =========================================
   Recommendation Item Properties
   ========================================= */

interface RecommendationItemProps {
  recommendation: Recommendation;
}

/* Category Icon Configuration */

const categoryIcons: Record<
  RecommendationCategory,
  LucideIcon
> = {
  "License Optimization": ShieldCheck,
  "Seat Optimization": Armchair,
  "AI Adoption": TrendingUp,
  "Training & Enablement": GraduationCap,
  "User Engagement": UsersRound,
  "Cost Optimization": Wallet,
};

/* Priority Configuration */

const priorityConfig: Record<
  RecommendationPriority,
  {
    label: string;
    className: string;
  }
> = {
  high: {
    label: "High Priority",
    className:
      "border-amber-200 bg-amber-50 text-amber-700",
  },

  medium: {
    label: "Medium Priority",
    className:
      "border-blue-200 bg-blue-50 text-blue-700",
  },

  low: {
    label: "Low Priority",
    className:
      "border-slate-200 bg-slate-50 text-slate-600",
  },
};

/* =========================================
   Reusable Recommendation Card
   ========================================= */

export default function RecommendationItem({
  recommendation,
}: RecommendationItemProps) {

  const Icon =
    categoryIcons[recommendation.category];

  const priority =
    priorityConfig[recommendation.priority];

  return (
    <article
      className="
        relative min-w-0 overflow-hidden
        rounded-xl border border-[#D7E0ED]
        border-l-[3px] border-l-[#0E7078]
        bg-white p-4 shadow-sm
        transition-all duration-200
        hover:border-l-[#0D9488]
        hover:shadow-md
        sm:p-5
      "
    >

      <div className="flex items-start gap-4">

        {/* Recommendation Number */}

        <div
          className="
            flex h-10 w-10 shrink-0
            items-center justify-center
            rounded-lg bg-[#E6F3F2]
            text-base font-bold
            text-[#0E7078]
            tabular-nums
          "
        >
          {String(recommendation.rank).padStart(2, "0")}
        </div>

        {/* Recommendation Content */}

        <div className="min-w-0 flex-1">

          {/* Title and Priority */}

          <div
            className="
              flex flex-wrap items-center
              justify-between gap-2
            "
          >

            <h2
              className="
                text-sm font-bold
                leading-relaxed text-slate-900
                sm:text-[15px]
              "
            >
              {recommendation.title}
            </h2>

            <span
              className={`
                shrink-0 rounded-md border
                px-2 py-1 text-[10px]
                font-semibold
                ${priority.className}
              `}
            >
              {priority.label}
            </span>

          </div>

          {/* Recommendation Description */}

          <p
            className="
              mt-2 text-xs leading-relaxed
              text-slate-600 sm:text-sm
            "
          >
            {recommendation.description}
          </p>

          {/* Recommendation Category */}

          <div
            className="
              mt-3 flex items-center
              gap-1.5 text-[11px]
              font-medium text-slate-500
            "
          >
            <Icon
              size={14}
              className="text-[#0E7078]"
            />

            <span>
              {recommendation.category}
            </span>
          </div>

        </div>

      </div>

    </article>
  );
}