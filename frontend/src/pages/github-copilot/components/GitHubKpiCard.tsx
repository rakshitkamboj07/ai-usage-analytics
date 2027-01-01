import type {
  LucideIcon,
} from "lucide-react";


// ============================================================
// SECTION 01 - Shared GitHub KPI Types
// ============================================================

export type GitHubKpiTone =
  | "blue"
  | "teal"
  | "purple"
  | "amber"
  | "rose"
  | "indigo"
  | "emerald"
  | "cyan"
  | "slate";


export interface GitHubKpiCardProps {

  label: string;

  value: string | number;

  description?: string;

  icon?: LucideIcon;

  tone?: GitHubKpiTone;

  className?: string;

}


// ============================================================
// SECTION 02 - Shared Colour Configuration
// ============================================================

const KPI_STYLES: Record<
  GitHubKpiTone,
  {
    border: string;
    iconBackground: string;
    iconColor: string;
  }
> = {

  blue: {
    border: "border-l-blue-500",
    iconBackground: "bg-blue-50",
    iconColor: "text-blue-600",
  },

  teal: {
    border: "border-l-teal-500",
    iconBackground: "bg-teal-50",
    iconColor: "text-teal-600",
  },

  purple: {
    border: "border-l-violet-500",
    iconBackground: "bg-violet-50",
    iconColor: "text-violet-600",
  },

  amber: {
    border: "border-l-amber-500",
    iconBackground: "bg-amber-50",
    iconColor: "text-amber-600",
  },

  rose: {
    border: "border-l-rose-500",
    iconBackground: "bg-rose-50",
    iconColor: "text-rose-600",
  },

  indigo: {
    border: "border-l-indigo-500",
    iconBackground: "bg-indigo-50",
    iconColor: "text-indigo-600",
  },

  emerald: {
    border: "border-l-emerald-500",
    iconBackground: "bg-emerald-50",
    iconColor: "text-emerald-600",
  },

  cyan: {
    border: "border-l-cyan-500",
    iconBackground: "bg-cyan-50",
    iconColor: "text-cyan-600",
  },

  slate: {
    border: "border-l-slate-500",
    iconBackground: "bg-slate-100",
    iconColor: "text-slate-600",
  },

};


// ============================================================
// SECTION 03 - Compact KPI Card
// ============================================================

export function GitHubKpiCard({

  label,

  value,

  description,

  icon: Icon,

  tone = "blue",

  className = "",

}: GitHubKpiCardProps) {

  const styles = KPI_STYLES[tone];

  return (

    <article
      className={[
        "relative flex h-full min-w-0 flex-col",
        "justify-center rounded-xl",
        "border border-slate-200/90",
        "border-l-[3px] bg-white",
        "px-4 py-3.5",
        "shadow-sm transition-shadow duration-200",
        "hover:shadow-md",
        styles.border,
        className,
      ].join(" ")}
    >

      {/* KPI label and icon */}

      <div className="flex items-start justify-between gap-2">

        <div className="min-w-0 flex-1">

          <p
            className={[
              "text-xs font-medium",
              "leading-4 text-slate-600",
            ].join(" ")}
          >

            {label}

          </p>

          {/* KPI value */}

          <p
            className={[
              "mt-1.5 text-2xl font-semibold",
              "leading-7 tracking-tight",
              "text-slate-900 tabular-nums",
              "break-words",
            ].join(" ")}
          >

            {value}

          </p>

        </div>

        {/* Compact icon */}

        {Icon && (

          <div
            className={[
              "flex h-8 w-8 shrink-0",
              "items-center justify-center",
              "rounded-lg",
              styles.iconBackground,
              styles.iconColor,
            ].join(" ")}
          >

            <Icon
              size={17}
              strokeWidth={1.9}
              aria-hidden="true"
            />

          </div>

        )}

      </div>

      {/* Supporting information */}

      {description && (

        <p
          className={[
            "mt-1.5 text-[11px]",
            "leading-4 text-slate-500",
          ].join(" ")}
        >

          {description}

        </p>

      )}

    </article>

  );

}


// ============================================================
// SECTION 04 - Shared Loading Skeleton
// ============================================================

export function GitHubKpiSkeleton() {

  return (

    <div
      aria-hidden="true"
      className={[
        "min-h-[100px] rounded-xl",
        "border border-slate-200",
        "bg-white px-4 py-3.5",
        "shadow-sm motion-safe:animate-pulse",
      ].join(" ")}
    >

      <div className="flex items-start justify-between gap-3">

        <div className="flex-1">

          <div className="h-3 w-24 rounded bg-slate-200" />

          <div className="mt-3 h-6 w-16 rounded bg-slate-200" />

        </div>

        <div className="h-8 w-8 rounded-lg bg-slate-100" />

      </div>

      <div className="mt-2 h-3 w-4/5 rounded bg-slate-100" />

    </div>

  );

}


// ============================================================
// SECTION 05 - Default Export
// ============================================================

export default GitHubKpiCard;