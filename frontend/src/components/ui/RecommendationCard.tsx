
import {
  Target,
  TrendingUp,
  UsersRound,
  Lightbulb,
} from "lucide-react";

export type RecommendationCategory =
  | "optimization"
  | "adoption"
  | "engagement"
  | "general";

export interface RecommendationItem {
  id: string;
  title: string;
  description: string;
  category: RecommendationCategory;
}

interface RecommendationCardProps {
  data: RecommendationItem;
}

const categoryConfig = {
  optimization: {
    icon: Target,
    color: "text-[#BE185D]",
    background: "bg-pink-50",
  },

  adoption: {
    icon: TrendingUp,
    color: "text-[#2563EB]",
    background: "bg-blue-50",
  },

  engagement: {
    icon: UsersRound,
    color: "text-[#4F46E5]",
    background: "bg-indigo-50",
  },

  general: {
    icon: Lightbulb,
    color: "text-amber-600",
    background: "bg-amber-50",
  },
};

export default function RecommendationCard({
  data,
}: RecommendationCardProps) {

  const config =
    categoryConfig[data.category] ?? categoryConfig.general;

  const Icon = config.icon;

  return (
    <article
      className="
        flex h-full min-w-0 items-start gap-3
        rounded-lg border border-[#D7E0ED]
        bg-white p-3
        transition-all duration-200
        hover:border-blue-200 hover:shadow-md
      "
    >
      {/* Recommendation Icon */}

      <div
        className={`
          flex h-10 w-10 shrink-0
          items-center justify-center
          rounded-lg
          ${config.background}
          ${config.color}
        `}
      >
        <Icon size={23} strokeWidth={2} />
      </div>

      {/* Recommendation Content */}

      <div className="min-w-0 flex-1">

        <h3 className="text-[13px] font-bold
          leading-snug text-slate-900">
          {data.title}
        </h3>

        <p className="mt-1 text-xs leading-relaxed
          text-slate-600">
          {data.description}
        </p>

      </div>
    </article>
  );
}
